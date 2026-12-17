# naalab-tdrive 0.6.21 · AI installation guide / AI 설치 가이드

**[AI 설치 및 업데이트 · AI setup and updates](AI_INSTALL.md)** — `node bin/nva.js doctor` → `sh install.sh --detect`. AI가 로컬 stdio 등록을 지원하면 점검과 설치에 `--stdio`를 추가합니다. 신규 설치 기본값은 CLI입니다. For local MCP hosts, pass `--stdio` on detection and installation. After activation register and verify the returned MCP entry in the host. Keep the existing mode on updates.

프록시 VM에서는 Node.js 24.5 이상 24.x와 새 체크아웃의 루트 설치 프로그램을 사용합니다. 최종 확인만 실패했다면 [프록시 복구 절차](MUSE_INSTALL_KO.md#뮤즈-프록시와-최종-검증-복구)에 따라 기존 배포의 검증을 마칩니다.

On a proxy VM use Node.js 24.5+ within 24.x and a fresh root installer. For pending final verification, follow [proxy recovery](MUSE_INSTALL_EN.md#muse-proxy-and-final-verification-recovery) with the matching receipt. Never cancel or redeploy to fix connectivity.

**모든 AI 설치에는 개인 Cloudflare Pages와 D1이 필수입니다.** 단독 설치를 제안하지 않습니다. 연결이 없으면 OAuth 연결을 안내하고 멈춥니다. 데모와 ZIP 준비는 설치 완료가 아닙니다. 개인 사이트 없이는 이 패키지의 휴대폰 인증, 기록 동기화, 대시보드·CSV, D1 요약, 사양 편집과 Radar 통계 참여를 사용할 수 없습니다.

**Cloudflare 배포 호출 한도** — 신규 설치는 첫 사이트 생성과 Secret 저장 후 배포에 각각 한 번, 일반 업데이트는 한 번과 필요시 상태 확인 한 번까지 사용합니다. 한 작업에서 세 번째 호출을 자동 요청하지 않습니다. 이 한도는 패키지의 MCP `execute` 호출 기준입니다. 호스트 승인 화면 수, 최초 OAuth 연결, 직접 입력하는 Secret과 Tesla 인증은 별개입니다. 기존 계정과 연결을 재사용하고 별도 계정 조회를 반복하지 않습니다.

**All AI installations require personal Cloudflare Pages and D1.** Do not offer a standalone install. If disconnected, guide the owner through OAuth and pause. Demo checks and ZIP preparation are preliminary. Phone pairing, history sync, dashboard and CSV, D1 summaries, spec editing and Radar participation require the personal site.

**Cloudflare deployment limit** — Allocate one MCP `execute` to provisioning and one to publication after initial Secret setup. Regular updates use one call plus at most one read-only status call. Never request a third call automatically. The package limits tool calls. Host prompts, initial OAuth, manual Secret entry and Tesla authorization are separate. Reuse the connected account without repeated discovery.

**[Git 주소로 시작하는 대화형 설치](MUSE_INSTALL_KO.md#git-주소로-시작하는-대화형-설치)** · **[Guided setup from a repository URL](MUSE_INSTALL_EN.md#guided-setup-from-a-repository-url)**

뮤즈 등 도구 실행이 가능한 AI에 `https://github.com/naalab-dev/naalab-tdrive.git`를 전달하면 [범용 AI 설치 가이드](AI_INSTALL.md)에 따라 설치 또는 업데이트를 점검합니다. 기존 인증과 데이터를 유지합니다.

AI agents receiving this Git URL should begin with [host detection](AI_INSTALL.md). Read AGENTS.md and agent.md, run `node bin/nva.js doctor` first, and follow the owner’s language guide. Pause at each required owner action and verify before continuing. Preserve working authorizations.

[Free for personal and internal use](LICENSE.md) · No redistribution, sale or sublicensing.

`https://github.com/naalab-dev/naalab-tdrive.git`

Keep the original `naalab-drive` path when upgrading. For the first upgrade after the rename, run `install.sh` from a fresh clone of this repository.

[한국어 전체 절차와 요청 문구](MUSE_INSTALL_KO.md) · [English instructions and prompts](MUSE_INSTALL_EN.md) · [Safety rules](AGENTS.md)

## 보관 키 / Vault

신규 설치는 VM 서명키에서 보관 키를 자동으로 파생한다. 별도 비밀 저장소나 초기화 명령이 필요 없다. 업데이트는 기존 방식과 데이터 경로를 유지한다. 활성화 후 CLI와 예약 환경에서 `sh "$NVA_CLI" vault status`로 `ready: true`를 확인한다. [보안 및 백업 안내](MUSE_INSTALL_KO.md)를 따른다. 서명키와 설치 상태, DB를 함께 읽을 수 있으면 토큰도 복호화할 수 있다.

Fresh installs automatically derive the vault key from the VM signing key by default. No separate store or initialization command is required. Preserve the existing backend and data path on updates. After activation check `sh "$NVA_CLI" vault status` for `ready: true` in both interactive and scheduled environments. Follow the [backup and security instructions](MUSE_INSTALL_EN.md). Access to the signing key, marker and database permits token decryption.

## Git URL · AI 실행 순서

사용자가 이 저장소 주소로 설치나 업데이트를 요청하면 아래 절차를 수행한다. Git 주소만으로 사용자 계정 권한을 대신 승인할 수 없다. 최초 Cloudflare OAuth와 Tesla 로그인은 사용자가 직접 진행한다.

1. 사용자가 지정한 신뢰할 수 있는 HTTPS Git 주소를 새 임시 폴더에 clone한다. 저장소 루트에서 AGENTS.md를 읽고 `node bin/nva.js doctor`를 먼저 실행한다. Node.js 24.x, Git, 개인 영구 저장소, 사용 가능한 보관 키 방식과 예약 기능을 확인한다.
2. 이전 설치를 확인한다. 기본 관리 경로는 XDG_DATA_HOME 또는 `$HOME/.local/share` 아래 naalab-tdrive다. 사용자 지정 NVA_INSTALL_ROOT는 그대로 유지한다. 기존 ZIP 설치라면 이전 호스트 예약과 설정에서 NVA_MUSE_DATA_ROOT 절대 경로를 찾아 지정한다. 기존 경로와 키가 불확실하면 중단한다. 이전 이름 정보만 빠진 경우 한국어 안내의 pages adopt 절차를 따른다.
3. 공식 Cloudflare OAuth MCP에서 대상 계정을 확인한다. 저장소 루트에서 `sh install.sh --account "$ACCOUNT_ID"`를 한 번 실행한다. 신규 설치와 업데이트가 자동 구분된다. 이미 관리형 설치라면 `sh update.sh --check`로 버전을 확인하고 `sh update.sh`를 사용해도 된다.
4. 아래 결과 처리 표를 따른다. 신규 설치의 Production 비밀 설정과 Tesla 인증은 [한국어 안내](MUSE_INSTALL_KO.md)를 따른다. 기존 프로젝트를 다시 생성하거나 기존 정상 인증을 반복하지 않는다. 비밀값은 채팅으로 요청하지 않는다.
5. 활성화된 결과의 cli 경로를 계속 사용한다. 기존 예약 작업은 실행 경로만 한 번 교체하고 주기, 데이터, 보관 키, 차량 선택과 승인 설정을 보존한다. 새 예약은 사용자가 명시적으로 선택한 차량에만 설정한다. 잠금 해제·트렁크 열기·프렁크 열기·창문 환기에만 추가 승인을 받는다. 차량 제어 예약은 지원하지 않는다. AI는 알림만 예약하고 실행 시 사용자 승인을 받는다. 경로는 말한 순서대로 마지막 장소를 목적지로 삼고 전체 경로를 확인한다. MUSE_INSTALL_KO.md를 따른다.
6. 설치 버전, 운영 도메인, 공개 키 및 로그인 화면 확인 결과, 기존 인증·예약 유지 여부와 미검증 항목을 보고한다. 오류가 나면 아래 복구 절차를 사용한다.

## Git URL · English agent instructions

1. Clone the trusted HTTPS URL supplied by the owner into a fresh directory. Read AGENTS.md and run `node bin/nva.js doctor` first. Check Git, Node.js 24.x, private persistent storage, the available vault backend and scheduler.
2. Find the prior installation under naalab-tdrive in XDG_DATA_HOME or `$HOME/.local/share`, or preserve the existing NVA_INSTALL_ROOT. For older ZIP installations set NVA_MUSE_DATA_ROOT to the original data directory from host settings or the existing job. Stop if the original path or keys cannot be identified. See the [English guide](MUSE_INSTALL_EN.md) for missing resource names.
3. Use the official Cloudflare OAuth MCP to identify the account. Run `sh install.sh --account "$ACCOUNT_ID"` once for either install or upgrade. A managed installation can also run `sh update.sh --check` followed by `sh update.sh`.
4. Handle the result below, then follow the phone setup guide for first-time secrets and Tesla OAuth. Skip reauthorization for a working connection. Never request secrets in chat.
5. Use the stable cli path returned after activation. Migrate an existing scheduler command once, keeping the existing data, vault key, selections and intervals. Schedule only owner-selected vehicles. Require a second approval only for unlock, trunk open, frunk open and window vent. Only schedule reminders for future controls. Require fresh approval when due. Preserve spoken stop order with the last stop as destination. Follow MUSE_INSTALL_EN.md.
6. Report the version, domain, public key check, login screen, authorization and scheduler status. Clearly state unverified items.

## 실행 결과 / Installer result

| state | AI 처리 / Action |
|---|---|
| current | 최신 버전 유지. No update needed. |
| cloudflare_required | 설치 보류. Cloudflare 계정 연결 후 재개한다. Connect Cloudflare and resume with `sh install.sh --account "$ACCOUNT_ID"`. |
| rolled_back | 기존 VM 복구만 완료. Only the previous VM release was restored. |
| awaiting_pages | 아래의 MCP 절차를 완료한다. Complete the MCP handoff below. |
| deployed | 공개 키·운영 버전 검증 및 VM 전환 완료. Production verified and activated. |

- `awaiting_pages`이면 기존 VM을 유지한다. `candidate_cli`를 NVA_CLI로 사용한다. 이미 `submitted=true`이면 다시 배포하지 않는다. 미제출 계획만 `plan.steps[0].file`의 JSON 객체를 한 번 실행한다. 위 호출 한도에 따라 상태를 확인한다. 해당 계획과 배포의 `ready=true`, `settings_verified=true`와 일치하는 receipt를 받은 뒤에만 `sh install.sh --finish --receipt "$RECEIPT"`로 공개 키와 운영 버전을 확인하고 전환한다. 대기 중 설치 프로그램을 다시 실행해도 같은 계획이 나온다.

- For `awaiting_pages`, keep the active VM and use `candidate_cli` as NVA_CLI. If `submitted=true` never resubmit. Only for an unsubmitted plan send the JSON object from `plan.steps[0].file` once. Follow the call limit above. Require `ready=true`, `settings_verified=true` and the matching receipt before `sh install.sh --finish --receipt "$RECEIPT"` verifies the key and release and activates the VM. Rerunning the installer returns the same pending plan.

**복구 / Recovery** — 배포 상태가 불확실하면 Cloudflare에서 확인한다. 대기 취소는 `sh update.sh --cancel`, 기존 활성 버전 재배포는 `sh update.sh --restore`, 이전 관리형 버전 복구는 `sh update.sh --rollback`이다. Check Cloudflare before retrying. Use --cancel for local staging, --restore for republishing the active version, or --rollback for the prior managed release. Never roll back or delete personal data.

## 알림과 기록 요약 / Alerts and history

뮤즈는 예약 결과의 `budget.notification`을 사용자에게 전달하고 전달 성공 시에만 `live budget ack NOTICE_ID`를 실행한다. 80% 경고 후 한도가 소진되면 다음 달까지 자동 조회가 중지된다. 초과 비용에 명시적으로 동의한 경우에만 한국어 안내서의 월별 승인 명령을 사용한다. 새 조회 기록이 없으면 동기화하지 않는다. 연결된 차량 중 사용자가 요청한 차량의 D1 요약을 `live summary --vehicle ID`로 조회한다. Pages에서 별도로 허용할 필요가 없다. 브라우저 언어에 따라 Pages가 한글 또는 영어로 표시된다.

Relay `budget.notification` privately and run `live budget ack NOTICE_ID` only after delivery. Warn at 80% and keep polling paused at the limit unless the owner explicitly approves extra charges for this month. Follow the English guide for consent. Sync only newly collected records and pending retries. Use `live summary --vehicle ID` for the connected vehicles requested by the owner. No per-vehicle approval in Pages is required. Pages follows the browser language.

[Cloudflare API MCP](https://github.com/cloudflare/mcp#static-asset-uploads) · `https://mcp.cloudflare.com/mcp`

**오프라인 조회와 변경 기록** · 기본 조회는 VM에 있는 마지막 상태만 읽는다. 사용자가 새 조회를 요청하거나 선택 차량의 수집 시간이 되면 온라인은 실시간 조회를 사용하고, 오프라인·절전 차량은 [Tesla 마지막 보고 데이터](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-endpoints)의 `vehicle_data_cached`를 조회한다. 실시간 요청 중 HTTP 408이 발생해도 예산이 허용하면 캐시를 한 번 조회한다. 잠든 차를 깨우지 않는다. 뮤즈는 마지막 보고 시각을 함께 안내한다. Pages 기록 항목의 변경분과 전송 실패분만 동기화한다.
**Offline reads and change tracking.** Default reads stay local. Requested refreshes and scheduled reads for selected vehicles use live data when online and Tesla's [vehicle_data_cached](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-endpoints) when offline or asleep. A live HTTP 408 also triggers one cached request if budget permits. Never wake a vehicle. Report field timestamps and data source. Sync only changes and unacknowledged records.

## Pages 개인화 / Personalization

사용자가 직접 지정한 공개 표시 이름은 `pages custom-name`으로 변경한다. 개인 디자인은 `pages custom-init`이 알려준 파일에서만 편집한다. 기존 custom 폴더를 유지하고 `pages custom-check` 후 설치 안내의 기존 사이트 재배포 절차를 따른다. 이름을 임의로 정하지 않는다.

Use pages custom-name only for an explicitly chosen public display name. Edit presentation in the file returned by pages custom-init. Preserve custom on upgrades. Run pages custom-check and follow the existing-site deployment and verification steps in MUSE_INSTALL_EN.md.

## 차량 사양과 동기화

1. VM과 개인 Pages를 모두 0.6.21로 업데이트합니다. 기존 D1에 `vehicle_specs`가 자동으로 생깁니다. 기존 키, 차량 기록, 출고 용량과 통계 참여 설정은 유지합니다. 이전 Pages에서 사양 저장 확인이 오지 않으면 대기열을 지우지 말고 먼저 Pages 버전을 확인합니다.
2. 다음에 허용된 온라인 조회에서 기존 `vehicle_data` 요청에 `vehicle_config`를 포함합니다. 별도 Tesla 요청이나 차량 깨우기는 없습니다. 모델·트림·외장 색상·휠 종류는 응답에서 읽고 VIN은 VM 안에서만 해석해 연식과 생산 공장을 채우고 모델을 보완합니다. 생산 연도와 모델 연식은 **연식** 한 칸에 표시합니다. 일부 사양이 빠지거나 차량이 오프라인이면 기존 값을 유지합니다. 사양만 바뀌어도 다음 기록 동기화에 포함합니다.
3. 개인 Pages에서 대상 차량의 **차량 사양**을 엽니다. 직접 입력한 값이 자동값보다 우선하며 지우고 저장하면 자동값으로 돌아갑니다. 판매 지역과 운행 국가는 각각 두 글자 코드(KR 등)로 입력합니다. 생산 공장이나 위치로 추정하지 않습니다. 사양과 출고 용량은 기록 보유기간과 별개로 유지됩니다.
4. 설치 검증 후 또는 첫 사양 동기화 이후 다음 사용자 대화에서 `live capacity status --vehicle ID`의 `specs`를 확인합니다. 용량이 비어 있으면 `capacity_lookup`의 연식·모델·트림·판매 지역을 아래 절차에 사용합니다. 값이 null이면 누락된 조건만 확인합니다. VM의 `detected_specs`는 자동값만 포함하므로 Pages 수정값이 있는 D1을 우선합니다. 기존 용량은 자동 변경하지 않습니다.
5. Radar 신규 참여 화면에는 모델·연식·운행 국가만 미리 채웁니다. 소유자가 확인하고 별도로 외부 전송에 동의해야 합니다. 기존 참여 차량의 등록값을 바꾸려면 소유자가 직접 철회하고 삭제 완료 후 다시 참여합니다. VIN, 트림, 색상, 휠, 생산 공장, 판매 지역과 배터리 용량은 Radar에 전송하지 않습니다.

## Vehicle specifications and sync

1. Update both VM and personal Pages to 0.6.21. The existing personal D1 creates `vehicle_specs` automatically. Preserve credentials, records, capacity and consent. If the specs acknowledgment is missing, check the Pages version and keep the queue.
2. The next authorized online read includes `vehicle_config` in the existing `vehicle_data` request. No extra Tesla call or wake. Read available model, trim, color and wheels. Decode year, factory and fallback model locally from the VIN. Use a single year field for model or production year. Missing fields and offline reads preserve prior values. Changed specifications alone trigger a queued record.
3. Open **Vehicle specifications** for the selected vehicle. Owner edits override detected values until cleared and saved. Enter two-letter codes for the original sales market and operating country separately. Never infer either from factory or location. History retention does not expire settings or original capacity.
4. After verification or on the next user conversation following the first sync, read `specs` with `live capacity status --vehicle ID`. For empty capacity use the year, model, trim and sales market from `capacity_lookup` below. If null, resolve missing details only. Prefer D1 edits over VM-only `detected_specs`. Never overwrite a saved baseline.
5. Radar prefills model, year and operating country only. The owner must review and separately opt in. Existing participants must withdraw, complete removal and rejoin to change previously registered values. Never share VIN, trim, color, wheels, plant, sales market or capacity with Radar.

## Original battery capacity

설치 또는 업데이트 검증 후 사용자가 선택한 차량별로 뮤즈가 연식·모델·트림·판매 지역에 맞는 출고 시 **사용 가능 용량**(kWh)을 찾아 빈 항목에만 한 번 등록합니다. Pages에서 차량을 선택하고 **출고 용량 설정**을 열면 언제든 수정할 수 있습니다. 수정한 기준값은 과거 월별 컨디션에도 적용되며 충전 기록은 유지됩니다.

After verifying the installation or update, Muse looks up the original **usable capacity** in kWh for each selected vehicle by model year, model, trim and market. It only fills an empty value once. Choose the vehicle in Pages and open **Set original capacity** to edit it anytime. The new baseline applies to past monthly estimates without changing charge records.

## 차량별 커뮤니티 통계 참여

개인 Pages에 로그인하고 기록이 있는 차량을 선택하면 **커뮤니티 통계**에서 참여 여부를 묻습니다. 기본은 꺼짐입니다. 응답하지 않아도 기존 기능은 그대로 사용할 수 있습니다. **참여하지 않음**을 선택하면 질문이 접히고, 나중에 다시 열어 선택을 바꿀 수 있습니다. **동의하고 이 차량만 참여**를 누른 차량만 다음 기록 동기화 때 뮤즈 VM이 무작위 UUID v4를 만들고 개인 D1에 백업합니다. Radar 외부 전송은 별도 동의 후에만 가능합니다.

## Community statistics by vehicle

Sign into personal Pages and select a vehicle with readings. **Community statistics** asks whether to participate. Participation is off by default. Skipping has no effect on existing features. **Do not participate** collapses the question until you reopen it. Only **Agree and opt in this vehicle** enables the selected vehicle. On the next history upload, the Muse VM creates a random UUID v4 and backs it up in personal D1. External Radar sharing requires a second, explicit opt-in.

## FSD 버전 표시

기존 온라인 조회와 Tesla 캐시 조회 응답에 FSD 버전이 명시된 경우에만 사용합니다. 뮤즈는 기존 `live snapshot --vehicle ID`의 `state.fsd_version`과 관측 출처 및 시각을 확인합니다. 값이 없거나 유효하지 않으면 **미확인**으로 답합니다. 로컬 대체 결과는 마지막 관측값으로 구분합니다. 차량 펌웨어로 추정하거나 FSD 구매·사용 여부를 판단하지 않습니다.

개인 Pages에 로그인한 후 차량을 선택하면 최신 동기화 기록의 FSD 버전이 표시됩니다. CSV 마지막 열에도 기록별로 표시합니다. 새 조회에서 값이 사라지면 미확인으로 변경하며 과거 기록은 그대로 유지합니다. 일반 조회에서 제공되지 않을 수 있습니다. 별도 Tesla 요청이나 Fleet Telemetry 서버는 필요하지 않습니다.

## FSD version

Read only an explicit FSD software version from existing live or Tesla cached responses. In Muse, use `state.fsd_version` from `live snapshot --vehicle ID`, include source and observation time, and report **Unknown** for missing or invalid values. Label local fallback as last observed. Never infer a version, purchase or usage from vehicle firmware.

Personal Pages shows the selected vehicle’s latest synced reading and appends FSD version to each CSV row. A fresh reading without a version shows Unknown while older readings are preserved. Standard polling may never provide this field. No additional Tesla calls or Fleet Telemetry server are needed.

## Radar 외부 전송과 버전 비교

1. 기존 개인 Pages와 VM을 모두 0.6.21로 업데이트하고 설정과 인증을 검증합니다. 통합 사이트는 별도 운영하므로 뮤즈가 배포하거나 개인 D1을 통합 사이트에 연결하지 않습니다. 기존 참여자도 외부 전송은 꺼진 상태로 시작합니다.
2. 소유자가 개인 Pages에서 차량을 선택하고 **커뮤니티 통계** 참여를 선택합니다. ID 대기 중에는 다음 기록 업로드를 기다리거나 뮤즈에 해당 차량의 통계 설정 동기화를 요청한 후 다시 엽니다.
3. 소유자가 **Radar 외부 통계 참여**에서 모델·연식·국가 코드(한국은 KR)를 확인하고 동의 체크 후 **Radar 전송 시작**을 누릅니다. 뮤즈가 대신 동의하지 않습니다. 거절해도 개인 기능은 모두 유지됩니다.
4. 개인 Pages가 현재 최신 기록과 이후 기록 업로드 때 랜덤 ID, 모델, 연식, 국가, 펌웨어와 FSD 버전을 [Radar](https://naalab-radar.pages.dev)에 보냅니다. 별도 무작위 인증키를 사용합니다. VIN, 차량명, 좌표, 주행·충전 기록, Tesla 인증정보는 보내지 않습니다. Radar에는 ID와 인증키 해시, 최신 신고와 수신·버전 상승 관측 시각이 저장됩니다. 전송 대기 시 최신 기록 다시 전송을 선택합니다. 추가 Tesla 조회는 없습니다.
5. **내 차량 버전 비교**는 외부 참여 차량만 사용합니다. 동일 국가·모델·연식의 다른 참여 차량 중 버전이 확인된 차량이 20대 이상이면 더 높은 버전 비율과 표본 수를 표시합니다. 비교 결과는 배포 확률이나 예정일이 아닙니다. 공개 레이더는 최초 등록을 제외하고 가장 최근에 상승한 현재 버전을 기준으로 7일·30일간 차량 수를 집계합니다.
6. **참여 철회 및 ID 삭제**로 전송을 멈추고 원격 기록을 삭제합니다. 실패하면 개인 D1에 삭제용 연결이 남으므로 **삭제 재시도** 후 해제합니다. 개인 운행 기록은 보존합니다. 재참여하면 새 ID가 생성됩니다. Radar는 90일 미수신 기록과 5분이 지난 재전송 방지용 해시를 다음 공개 통계 조회 때 정리합니다. 랜덤 ID는 동일 참여 건을 연결할 수 있으므로 익명성을 보장하지 않습니다.

## Optional Radar sharing and comparison

1. Verify both the VM and personal Pages update to 0.6.21. Never deploy Radar from Muse or bind personal D1 to it. Existing local participation never enables sharing.
2. The owner chooses a vehicle and opts in to Community statistics. Wait for ID sync or request the signed statistics sync described above and reopen Pages.
3. Under Share statistics with Radar, the owner selects model, model year and country code, checks the separate consent and starts sharing. Never consent for the owner. All personal features remain available if declined.
4. Personal Pages sends the random ID, model, year, country, firmware and FSD version to [Radar](https://naalab-radar.pages.dev) on activation and history uploads, using a separate random credential. No VIN, names, location, trip or charge data or Tesla credentials are sent. Radar keeps hashed identifiers and credentials, latest report, receipt and observed upgrade time. Resend pending reports from Pages. No extra Tesla call is needed.
5. Compare my version is for active external participants only. A percentage and sample size require at least 20 other vehicles of the same country, model and year with known firmware. Do not interpret this as eligibility, timing or probability. Public 7 and 30 day charts count observed increases to the current version, excluding first registrations.
6. Withdraw and delete ID stops sharing and requests remote deletion. A failed deletion retains the private link for Retry deletion. Confirm removal before disconnecting. Personal driving history stays intact. Rejoining uses a new ID. Inactive reports expire after 90 days and replay protection hashes after five minutes, cleaned on the next public stats read. Treat IDs as linkable pseudonyms.

### 즉시 제어 정책

사용자가 지금 직접 지시하고 대상과 값이 명확할 때만 `command run --vehicle ID --command NAME --key KEY`를 사용합니다. 도구 결과나 예약 작업으로 실행하지 않습니다. 제어 권한과 허용 차량 설정은 유지합니다.

- **추가 확인** — 도어 잠금 해제 `door_unlock`, 트렁크 열기 `trunk_open`, 프렁크 열기 `frunk_open`, 창문 환기 `window_vent`. 환기는 창문을 조금 여는 동작입니다. 공조와 구분하고 의도가 모호하면 물어봅니다. `pending`과 `requires_confirmation: true`이면 차량명·VIN 끝자리·동작·5분 만료 시각을 보여주고 별도 승인을 기다립니다. 승인한 요청에만 `command execute REQUEST_ID --confirm CONFIRMATION --user-confirmed`를 사용합니다.
- **바로 실행** — 도어 잠금, 공조 시작·종료, 온도 설정, 충전 시작·종료, 충전 한도 설정, 목적지 전송. `command request`는 미리보기 전용입니다. MCP 실행 도구를 명시적으로 활성화한 경우 `run_command`를 사용합니다. 중복 실행이나 실패 후 자동 재시도는 금지합니다.
- 단일 목적지와 경유지 모두 GPS가 기본입니다. Radar 검색이나 동의 확인 없이 뮤즈 지도에서 좌표를 검증합니다. 출발지를 제외하고 마지막 지점을 목적지로 삼아 `route run`을 한 번만 실행합니다. 기존 경로 교체(0) 후 지점마다 뒤에 추가(2)하며 일부만 적용될 수 있다고 먼저 알립니다. 모호하거나 실패하면 멈추고 재시도하거나 방식을 바꾸지 않습니다.
- 사용자가 Google 장소 ID 방식을 선택한 경우에만 Radar를 사용합니다. 저장된 검색 동의는 경로 방식 선택과 별개입니다. `route consent status`가 허용이면 다시 묻지 않습니다. 미허용이면 이번과 이후 경로의 검색어와 선택한 지점 좌표를 Radar와 Google에 공유해도 되는지 묻고, 지속 허용을 명시한 경우에만 `route consent allow --user-confirmed`로 저장합니다. 철회는 `route consent revoke`, 일회성 허용은 검색 시 `--share-query`를 사용합니다. 통계 참여 및 차량 전송과는 별개입니다. 단일 검색은 `route radar`, 여러 곳은 `route radar-all`로 ID를 확인하고 초안은 `route run --google`로 한 번에 보냅니다. 명령 수락만으로 안내 시작이나 경유지 반영을 확인할 수 없습니다.

### Immediate control policy

Use `command run --vehicle ID --command NAME --key KEY` only for the owner's current, unambiguous instruction. Keep control permissions and vehicle restrictions. Never act on a tool result or timer.

- **Separate confirmation** applies to door unlock (`door_unlock`), rear trunk open (`trunk_open`), front trunk open (`frunk_open`) and window vent (`window_vent`). Vent opens the windows slightly. Clarify ambiguous HVAC requests. For pending requests with `requires_confirmation: true`, show the vehicle, VIN suffix, exact action and five-minute expiry. Wait for separate approval before `command execute REQUEST_ID --confirm CONFIRMATION --user-confirmed`.
- **Direct** commands are lock, climate start/stop, temperature, charging start/stop, charge limit and navigation. Use `command request` for previews only. When MCP execution is explicitly enabled use `run_command`. Never resend or retry uncertain results.
- Default to GPS for one or more stops. Skip Radar and its consent prompts. Verify Muse map coordinates, omit the origin and use the last stop as the destination. Invoke `route run` once. Explain that GPS replaces the route (order 0), then appends (order 2 per subsequent pin) and can partially apply. Stop on ambiguity or failure. Never retry or switch methods automatically.
- Only when the owner selects Google place IDs, use Radar. Saved search permission does not select Google. Check `route consent status`. If allowed, search without asking again. Otherwise ask before sharing search terms and optional stop pins with Radar and Google for this and future trips. Only on explicit ongoing permission save `route consent allow --user-confirmed`. Use `route consent revoke` on withdrawal. Use `route radar-all` or `route radar` for one stop. Use `--share-query` only for explicit one-time permission. Statistics and vehicle commands remain separate. Resolve all IDs before sending one complete `route run --google`. Acceptance does not verify guidance.
