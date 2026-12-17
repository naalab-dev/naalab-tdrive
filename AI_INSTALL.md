# Git 주소로 AI에 연결하기 · Connect an AI from Git

[https://github.com/naalab-dev/naalab-tdrive.git](https://github.com/naalab-dev/naalab-tdrive.git)

## 한국어

이 주소를 받은 AI는 사용자의 언어로 설치 또는 업데이트 점검을 시작합니다. 별도 지시 없이 저장소를 읽고 실행할 수 있는 호스트에서만 주소 하나로 시작할 수 있습니다. 사용자가 직접 진행할 작업은 한 단계씩 안내합니다.

1. **실행 환경 확인** — 개인 전용 컴퓨터나 VM에 POSIX 셸, Git, Node.js 24.x(프록시 환경은 24.5 이상), 본인만 접근할 수 있는 영구 저장 공간이 필요합니다. 임시 작업 공간에 키를 만들지 마세요. URL 방식의 원격 MCP만 지원하고 셸 접근도 없으면 여기서 멈춥니다. 로컬 서버를 인터넷에 공개하지 마세요.
2. **기존 설치 찾기** — 신뢰하는 주소를 새 임시 폴더에 복제하고 루트의 AGENTS.md와 agent.md를 읽습니다. 먼저 `node bin/nva.js doctor`를 실행합니다. 호스트의 기존 작업과 설정에서 원래 설치 경로를 확인합니다. 이전에 지정한 `NVA_INSTALL_ROOT`와 ZIP 설치의 `NVA_MUSE_DATA_ROOT`를 보존합니다. 이전 설치가 의심되는데 경로가 불명확하면 새 설치를 만들지 마세요.
3. **연결 방식 자동 선택** — 아래 표에 따라 AI가 자신의 로컬 도구 등록 기능을 확인해 `sh install.sh --detect`를 실행합니다. CLI와 MCP를 임시 데모 데이터로 검사합니다. 이 검사는 개인 Cloudflare 리소스를 생성하지 않습니다. `blocked`면 원인을 해결한 뒤 다시 확인합니다. `private_storage`는 경로 권한 검사이며 재시작 뒤 보존 여부는 호스트에서 확인합니다.
4. **설치 및 업데이트** — [한국어 대화형 안내](MUSE_INSTALL_KO.md#git-주소로-시작하는-대화형-설치)와 [설치 결과 처리](agent.md#실행-결과--installer-result)를 따릅니다. 어느 방식이든 개인 Pages와 D1, Cloudflare OAuth MCP가 필요합니다. 연결이 없다면 호스트의 실제 승인 UI로 안내하고 기다립니다. 계정 변경 전 사용자의 의사를 확인합니다. Tesla 앱 등록, Secret 입력, 소유자 인증은 개인 화면에서 진행합니다. 기존 정상 인증은 유지합니다. 키·토큰·콜백 주소를 채팅에 요구하지 마세요.
5. **연결 확인** — `deployed` 또는 `current`에서 반환한 고정 `cli`를 사용합니다. `sh "$NVA_CLI" vault status`에서 준비 상태를 확인하고 `sh "$NVA_CLI" live auth status`로 인증 상태를 확인합니다. MCP는 아래 등록 절차까지 진행합니다. 로그인만으로 실차 접근에 성공했다고 보고하지 마세요. 사용자 요청 없이 차량을 조회·제어하지 마세요.

## English

On receipt of the repository URL, begin guided installation or update in the owner's language. A URL alone works only when the host can read the repository and execute tools. Give one owner action at a time.

1. Require a single-user private machine or VM with a POSIX shell, Git, Node 24.x (24.5+ on proxies) and private persistent storage. Stop on ephemeral-only or remote-MCP-only hosts with no local execution. Never expose stdio through a public listener.
2. Clone the trusted URL into a fresh temporary directory. Read AGENTS.md and agent.md and run `node bin/nva.js doctor` first. Recover custom `NVA_INSTALL_ROOT` and original ZIP `NVA_MUSE_DATA_ROOT` from the existing host configuration or job. If an existing installation cannot be located, stop before creating another.
3. Determine local tool registration support from the actual host capabilities. Use the table below and run `sh install.sh --detect`. The CLI and stdio handshake use temporary demo data without provisioning. Resolve any `blocked` result first. Confirm persistence with the host because `private_storage` only checks local permissions.
4. Follow [guided setup](MUSE_INSTALL_EN.md#guided-setup-from-a-repository-url) and the [installer result table](agent.md#실행-결과--installer-result). Both modes require personal Pages and D1 and the official Cloudflare OAuth MCP. If disconnected, guide the owner to their host's connection UI and wait. Confirm intent before account changes. Use private screens for Tesla app registration, Secrets and owner authorization. Preserve working authorizations. Never request credentials, tokens or callback URLs in chat.
5. Only use the stable `cli` returned by `deployed` or `current`. Set NVA_CLI to that path and check `sh "$NVA_CLI" vault status` and `sh "$NVA_CLI" live auth status`. Complete MCP registration below if selected. Do not infer vehicle access from token presence or send vehicle requests during checks.

## 자동 선택과 업데이트 · Automatic selection and updates

| Host capability / 호스트 기능 | Action / 실행 |
|---|---|
| Shell, no confirmed local registration / 로컬 등록 미확인 | `sh install.sh --detect` → CLI on a new install |
| Host supports local stdio registration / 로컬 stdio 등록 가능 | `sh install.sh --detect --stdio` → MCP. Pass `--stdio` also on install or update, or set `NVA_HOST_STDIO=1` for both phases. |
| Host directly supports a dedicated JSON file / 전용 JSON 설정 지원 | Set `NVA_HOST_MCP_CONFIG` to the host-approved absolute path in **every** phase, including `--finish`. This selects MCP. |
| Explicit selection / 직접 지정 | `--transport cli` or `--transport mcp`. Default `auto` keeps the saved mode when no signal is available. `NVA_HOST_STDIO=0` disables automatic local MCP selection. |

`--detect`는 설정을 저장하지 않습니다. AI가 호스트에서 확인한 옵션을 설치 명령에도 적용합니다. Cloudflare MCP 사용 가능 여부만으로 로컬 stdio 지원을 판단하지 마세요. 아래 명령은 해당 단계에서 하나만 실행합니다. `--detect` is read-only for the installation. Repeat the chosen signal on the real installer. Cloudflare MCP access alone does not prove local stdio support. Run only the applicable step.

| operation | Next step / 다음 단계 |
|---|---|
| install, migrate, continue | `sh install.sh --account "$ACCOUNT_ID"` plus the host signal above. Verify the original data path first. |
| update | `sh update.sh --check` then `sh update.sh` with the same signal. Reuse the saved account, vault, project and D1. |
| resume | Recover the existing plan and matching successful status receipt using agent.md. Never submit the deployment again. Use `sh install.sh --finish --receipt "$RECEIPT"` only after verification. |

## 로컬 MCP 등록 · Local MCP registration

- `configured` 또는 `unchanged`이면 호스트에서 새로 고침 후 초기화와 도구 목록을 확인합니다. `use_host_tool`이면 반환된 `mcp.mcpServers["naalab-tdrive"]` 한 항목만 호스트의 공식 등록 도구로 추가합니다. 기존 등록이 같으면 재사용합니다. 충돌 시 덮어쓰지 말고 CLI로 작업할 수 있음을 알립니다. 등록 실패로 Pages를 다시 배포하지 않습니다.
- With `configured` or `unchanged`, reload the local server. For `use_host_tool`, add the returned `mcp.mcpServers["naalab-tdrive"]` entry through the host's documented registration tool. Reuse identical entries. On conflicts or config errors preserve the existing settings and report CLI availability. Do not redeploy Pages to repair registration.
- JSON 자동 등록은 호스트가 지정한 개인 설정 파일만 대상으로 합니다. 공유 저장소나 임시 체크아웃에 등록하지 마세요. Use only a trusted private, user-owned JSON object with an `mcpServers` map, named `mcp.json`, `.mcp.json` or `claude_desktop_config.json`. The parent must already exist. Do not print the existing file. Never put secrets in registration JSON. The host must supply Node on PATH and any pre-existing secret backend securely.
- `host_registration_verified: false` means the installer cannot confirm the host loaded the server. Verify `initialize` and `tools/list` inside the host, including `get_vehicle`, without calling a vehicle tool. Restart the server after updates to load the new code. The managed launcher resolves the active version through `current`. CLI selection does not delete prior host entries.
- 기본 MCP는 차량 실행 도구를 노출하지 않습니다. 제어 권한을 자동으로 켜지 마세요. 지도·예약 기능은 호스트가 제공할 때만 사용합니다. Keep execution disabled by default. Follow AGENTS.md for confirmations, host map access and scheduling. Preserve a single existing CLI collection job and verify its vault context. Report unverified features explicitly.
