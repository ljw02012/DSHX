# DSHA 0.3.0-20261220.1043-dsh0.3.0-rc.4 / build360

- 내장 DSH를 `0.3.0-rc.2`에서 `0.3.0-rc.4`로 업그레이드: `tools/dsh-runtime`의 131개 의존성과 `package-lock.json`을 모두 동기화했고, 61개 활성 런타임 패치와 전용 패치의 버전 고정·`packageIntegrity`를 rc.4로 갱신하며 `dsh-runtime.bin`을 재생성했습니다(207,711,884 B, SHA-256 `4c6f3fe4…`).
- 버전 계약 동기화: `Constants.DSH_VERSION`, `DshVersionPolicy`(rc.4가 5번째), `RuntimeTools` LAN 설정 계약, `lan-settings-upstream-contract.json`, `runtime-descriptor.json`(dataRead에 rc.2 추가, runtimeId `5c0879c4…`), `managed-package-proofs.json`.
- 데이터 호환: rc.2와 rc.4의 저장소·세션·설정 핵심 판독 모듈은 코드 바이트가 동일합니다. `dsh-0.3.0-rc.2`의 전방 읽기만 선언하며 더 오래된 버전이나 롤백 간선은 선언하지 않습니다.
- 버전 및 문서: `versionCode 360` / `0.3.0-20261220.1043-dsh0.3.0-rc.4`; README, BUILD, AGENTS, CHANGELOG와 10개 언어 설명 동기화.
- **미검증 / 미수용**: Linux arm64 런타임 아카이브, 관리 증명, 디스크립터는 로컬에서 검증했습니다. Gradle/JUnit, 전체 host 테스트, 기기 덮어쓰기 업그레이드, 구버전 복구는 실행하지 않았습니다. 기존 `fixed-inputs-20261105e` 번들은 아직 구 런타임이므로 CI 릴리스 전 새 `dsh-runtime.bin`으로 재구성·업로드해야 합니다.
- **로컬 빌드**: Gradle `assembleStandardRelease` 비서명 빌드를 로컬에서 완료하고, 로컬 테스트 인증서로 v1/v2/v3 서명, 16KB zipalign, APK 자산 검증을 수행했습니다(패키지 `dsh.android.client`, versionCode 360). 기기 덮어쓰기 업그레이드와 전체 단위 테스트는 아직 실행하지 않았습니다.
