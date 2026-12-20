# DSHA 0.3.0-20261215.1900-dsh0.3.0-rc.2 / build358

- 번들 DSH를 0.2.2-rc.1에서 0.3.0-rc.2로 업그레이드; 61개 active 런타임 패치와 specialized 패치를 rc.2에 재고정, host manifest 255항목.
- Node 런타임 고정: Node 24.22.3 고정, Node 런타임 게이트·설치 배치·준비 스탬프·APK 소스 바이트 다이제스트 게이트 추가.
- rc.2 적응: 브리지 인증, WebServer 진입, 작업 알림, status-overlay, launch-target, fs-search-scope, conversation-stop, profile-settings, RuntimeTrial 등; 번들 플러그인과 mcp-version-negotiation 적응; user-only skill approval 패치 추가.
- **미검증 / 미수용**: 실제 rc.2 런타임 아카이브와 테스트 픽스처 전체 검증 미완료, Android/실기기/APK 빌드 미실행, Schedule/SQLite 버전 간 데이터 호환 및 구버전 recovery 미검증. 본 빌드는 미출시이며 전체 수용을 통과하지 않았습니다.
