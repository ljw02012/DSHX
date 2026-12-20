# DSHA 0.3.0-20261215.1900-dsh0.3.0-rc.2 / build358

- 同梱 DSH を 0.2.2-rc.1 から 0.3.0-rc.2 に更新。61 件の active ランタイムパッチと specialized パッチを rc.2 に再アンカーし、host manifest は 255 項目。
- Node ランタイムを固定：Node 24.22.3 をロックし、Node ランタイムゲート、インストール配置、準備スタンプ、APK ソースバイトのダイジェストゲートを追加。
- rc.2 対応：ブリッジ認証、WebServer 准入、タスク通知、status-overlay、launch-target、fs-search-scope、conversation-stop、profile-settings、RuntimeTrial など。同梱プラグインと mcp-version-negotiation を対応、user-only skill approval パッチを追加。
- **未検証 / 未受入**：実際の rc.2 ランタイムアーカイブとテストフィクスチャの全量検証は未完了、Android / 実機 / APK ビルドは未実行、Schedule / SQLite のバージョン間データ互換と旧版 recovery は未検証。本ビルドは未リリースであり、完全な受入も未完了です。
