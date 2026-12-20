# DSHA 0.3.0-20261216.0755-dsh0.3.0-rc.2 / build359

- 번들 DSH를 0.2.2-rc.1에서 0.3.0-rc.2로 업그레이드; 61개 active 런타임 패치와 specialized 패치를 rc.2에 재고정, host manifest 255항목.
- Node 런타임 고정: Node 24.22.3 고정, Node 런타임 게이트·설치 배치·준비 스탬프·APK 소스 바이트 다이제스트 게이트 추가.
- rc.2 적응: 브리지 인증, WebServer 진입, 작업 알림, status-overlay, launch-target, fs-search-scope, conversation-stop, profile-settings, RuntimeTrial 등; 번들 플러그인과 mcp-version-negotiation 적응; user-only skill approval 패치 추가.
- 최초 환경 준비 시 LAN 설정 되쓰기 계약 수정: `RuntimeTools`는 내장 `0.3.0-rc.2`만 허용하고 계약의 5개 앵커를 요구하도록 변경; `DshVersionPolicy`에 rc.2를 추가해 버전/앵커 불일치로 인한 `LAN_SETTINGS_VERSION` 실패 방지.
- **미검증 / 미수용, 로컬 테스트 서명 프리릴리스**: 실제 rc.2 런타임 아카이브와 테스트 픽스처, 버전 간 데이터 호환, 구버전 recovery의 전체 검증은 미완료입니다. APK는 로컬에서 빌드했지만 4개 언어의 rc.2 문구 부족으로 `verifyWebLanguages`는 건너뛰었고, 실기기 수용도 남아 있습니다. 이 패키지는 공식 릴리스가 아니며 전체 수용을 통과하지 않았습니다.
