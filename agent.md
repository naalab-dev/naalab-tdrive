# NAALab Drive 0.6.2 · Muse installation guide / 뮤즈 설치 가이드

[한국어 전체 절차와 요청 문구](MUSE_INSTALL_KO.md) · [English instructions and prompts](MUSE_INSTALL_EN.md) · [Safety rules](AGENTS.md)

## 보관 키 / Vault

신규 설치는 VM 서명키에서 보관 키를 자동으로 파생한다. 별도 비밀 저장소나 초기화 명령이 필요 없다. 업데이트는 기존 방식과 데이터 경로를 유지한다. 활성화 후 CLI와 예약 환경에서 `sh "$NVA_CLI" vault status`로 `ready: true`를 확인한다. [보안 및 백업 안내](MUSE_INSTALL_KO.md)를 따른다. 서명키와 설치 상태, DB를 함께 읽을 수 있으면 토큰도 복호화할 수 있다.

Fresh installs automatically derive the vault key from the VM signing key by default. No separate store or initialization command is required. Preserve the existing backend and data path on updates. After activation check `sh "$NVA_CLI" vault status` for `ready: true` in both interactive and scheduled environments. Follow the [backup and security instructions](MUSE_INSTALL_EN.md). Access to the signing key, marker and database permits token decryption.

## Git URL · 뮤즈 실행 순서

사용자가 이 저장소 주소로 설치나 업데이트를 요청하면 아래 절차를 수행한다. Git 주소만으로 사용자 계정 권한을 대신 승인할 수 없다. 최초 Cloudflare OAuth와 Tesla 로그인은 사용자가 직접 진행한다.

1. 사용자가 지정한 신뢰할 수 있는 HTTPS Git 주소를 새 임시 폴더에 clone한다. 저장소 루트에서 AGENTS.md를 읽고 `node bin/nva.js doctor`를 먼저 실행한다. Node.js 24.x, Git, 개인 영구 저장소, 사용 가능한 보관 키 방식과 예약 기능을 확인한다.
2. 이전 설치를 확인한다. 기본 관리 경로는 XDG_DATA_HOME 또는 `$HOME/.local/share` 아래 naalab-drive다. 사용자 지정 NVA_INSTALL_ROOT는 그대로 유지한다. 기존 ZIP 설치라면 이전 호스트 예약과 설정에서 NVA_MUSE_DATA_ROOT 절대 경로를 찾아 지정한다. 기존 경로와 키가 불확실하면 중단한다. 이전 이름 정보만 빠진 경우 한국어 안내의 pages adopt 절차를 따른다.
3. 공식 Cloudflare OAuth MCP에서 대상 계정을 확인한다. 저장소 루트에서 `sh install.sh --account "$ACCOUNT_ID"`를 한 번 실행한다. 신규 설치와 업데이트가 자동 구분된다. 이미 관리형 설치라면 `sh update.sh --check`로 버전을 확인하고 `sh update.sh`를 사용해도 된다. 로컬 전용 설치는 `--local`을 사용하고 Pages 미배포를 구분해 보고한다.
4. 아래 결과 처리 표를 따른다. 신규 설치의 Production 비밀 설정과 Tesla 인증은 [한국어 안내](MUSE_INSTALL_KO.md)를 따른다. 기존 프로젝트를 다시 생성하거나 기존 정상 인증을 반복하지 않는다. 비밀값은 채팅으로 요청하지 않는다.
5. 활성화된 결과의 cli 경로를 계속 사용한다. 기존 예약 작업은 실행 경로만 한 번 교체하고 주기, 데이터, 보관 키, 차량 선택과 승인 설정을 보존한다. 새 예약은 사용자가 명시적으로 선택한 차량에만 설정한다. 즉시 제어는 차량·동작·값·만료 시각을 매번 확인한다. 공조·충전 예약만 최초 승인 후 실행한다. 경로는 말한 순서대로 마지막 장소를 목적지로 삼고 전체 경로를 확인한다. MUSE_INSTALL_KO.md를 따른다.
6. 설치 버전, 운영 도메인, 공개 키 및 로그인 화면 확인 결과, 기존 인증·예약 유지 여부와 미검증 항목을 보고한다. 오류가 나면 아래 복구 절차를 사용한다.

## Git URL · English agent instructions

1. Clone the trusted HTTPS URL supplied by the owner into a fresh directory. Read AGENTS.md and run `node bin/nva.js doctor` first. Check Git, Node.js 24.x, private persistent storage, the available vault backend and scheduler.
2. Find the prior installation under naalab-drive in XDG_DATA_HOME or `$HOME/.local/share`, or preserve the existing NVA_INSTALL_ROOT. For older ZIP installations set NVA_MUSE_DATA_ROOT to the original data directory from host settings or the existing job. Stop if the original path or keys cannot be identified. See the [English guide](MUSE_INSTALL_EN.md) for missing resource names.
3. Use the official Cloudflare OAuth MCP to identify the account. Run `sh install.sh --account "$ACCOUNT_ID"` once for either install or upgrade. A managed installation can also run `sh update.sh --check` followed by `sh update.sh`. Use --local only for VM-only installation.
4. Handle the result below, then follow the phone setup guide for first-time secrets and Tesla OAuth. Skip reauthorization for a working connection. Never request secrets in chat.
5. Use the stable cli path returned after activation. Migrate an existing scheduler command once, keeping the existing data, vault key, selections and intervals. Schedule only owner-selected vehicles. Confirm each immediate command independently. Only approved climate and charging reservations run unattended. Preserve spoken stop order with the last stop as destination. Follow MUSE_INSTALL_EN.md.
6. Report the version, domain, public key check, login screen, authorization and scheduler status. Clearly state unverified items.

## 실행 결과 / Installer result

| state | 뮤즈 처리 / Action |
|---|---|
| current | 최신 버전 유지. No update needed. |
| installed, updated, rolled_back | VM만 변경됨. VM only. Use `sh install.sh --deploy --account "$ACCOUNT_ID"` for Pages. |
| awaiting_pages | 아래의 MCP 절차를 완료한다. Complete the MCP handoff below. |
| deployed | 공개 키·운영 버전 검증 및 VM 전환 완료. Production verified and activated. |

**MCP** — `plan.steps`의 각 파일을 JSON 객체로 읽어 공식 Cloudflare MCP execute에 전달한다. verified=true 이후에만 두 번째 단계를 진행한다. 이미 제출된 경우 배포를 반복하지 않는다. `candidate_cli`로 mcp-status를 확인한다. ready=true와 settings_verified=true 확인 후 결과의 receipt를 RECEIPT에 넣고 `sh install.sh --finish --receipt "$RECEIPT"`로 활성화한다. 인증된 전용 실행 파일이 있는 호스트는 NVA_CF_MCP_EXECUTE를 사용해 위 과정을 자동 실행할 수 있다.

Send the JSON object from each plan.steps file to Cloudflare MCP execute. Require verified=true before step two. Check submitted deployments instead of repeating them. Use candidate_cli for the mcp-status request, pass the result to execute and wait for ready=true and settings_verified=true. Set RECEIPT to the returned receipt. Run `sh install.sh --finish --receipt "$RECEIPT"` to activate. A trusted NVA_CF_MCP_EXECUTE adapter automates this handoff when available.

**복구 / Recovery** — 배포 상태가 불확실하면 Cloudflare에서 확인한다. 대기 취소는 `sh update.sh --cancel`, 기존 활성 버전 재배포는 `sh update.sh --restore`, 이전 관리형 버전 복구는 `sh update.sh --rollback`이다. Check Cloudflare before retrying. Use --cancel for local staging, --restore for republishing the active version, or --rollback for the prior managed release. Never roll back or delete personal data.

## 알림과 기록 요약 / Alerts and history

뮤즈는 예약 결과의 `budget.notification`을 사용자에게 전달하고 전달 성공 시에만 `live budget ack NOTICE_ID`를 실행한다. 80% 경고 후 한도가 소진되면 다음 달까지 자동 조회가 중지된다. 초과 비용에 명시적으로 동의한 경우에만 한국어 안내서의 월별 승인 명령을 사용한다. 새 조회 기록이 없으면 동기화하지 않는다. 연결된 차량 중 사용자가 요청한 차량의 D1 요약을 `live summary --vehicle ID`로 조회한다. Pages에서 별도로 허용할 필요가 없다. 브라우저 언어에 따라 Pages가 한글 또는 영어로 표시된다.

Relay `budget.notification` privately and run `live budget ack NOTICE_ID` only after delivery. Warn at 80% and keep polling paused at the limit unless the owner explicitly approves extra charges for this month. Follow the English guide for consent. Sync only newly collected records and pending retries. Use `live summary --vehicle ID` for the connected vehicles requested by the owner. No per-vehicle approval in Pages is required. Pages follows the browser language.

[Cloudflare API MCP](https://github.com/cloudflare/mcp#static-asset-uploads) · `https://mcp.cloudflare.com/mcp`

**오프라인 조회와 변경 기록** · 기본 조회는 VM에 있는 마지막 상태만 읽는다. 사용자가 새 조회를 요청하거나 선택 차량의 수집 시간이 되면 온라인은 실시간 조회를 사용하고, 오프라인·절전 차량은 [Tesla 마지막 보고 데이터](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-endpoints)의 `vehicle_data_cached`를 조회한다. 실시간 요청 중 HTTP 408이 발생해도 예산이 허용하면 캐시를 한 번 조회한다. 잠든 차를 깨우지 않는다. 뮤즈는 마지막 보고 시각을 함께 안내한다. Pages 기록 항목의 변경분과 전송 실패분만 동기화한다.
**Offline reads and change tracking.** Default reads stay local. Requested refreshes and scheduled reads for selected vehicles use live data when online and Tesla's [vehicle_data_cached](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-endpoints) when offline or asleep. A live HTTP 408 also triggers one cached request if budget permits. Never wake a vehicle. Report field timestamps and data source. Sync only changes and unacknowledged records.
