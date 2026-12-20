# DSHA 0.3.0-20261216.0755-dsh0.3.0-rc.2 / build359

- 同梱 DSH を 0.2.2-rc.1 から 0.3.0-rc.2 に更新。61 件の active ランタイムパッチと specialized パッチを rc.2 に再アンカーし、host manifest は 255 項目。
- Node ランタイムを固定：Node 24.22.3 をロックし、Node ランタイムゲート、インストール配置、準備スタンプ、APK ソースバイトのダイジェストゲートを追加。
- rc.2 対応：ブリッジ認証、WebServer 准入、タスク通知、status-overlay、launch-target、fs-search-scope、conversation-stop、profile-settings、RuntimeTrial など。同梱プラグインと mcp-version-negotiation を対応、user-only skill approval パッチを追加。
- 初回環境準備時の LAN 設定書き戻し契約を修正：`RuntimeTools` は同梱の `0.3.0-rc.2` のみを受け付け、契約の 5 つのアンカーを必須化。`DshVersionPolicy` に rc.2 を追加し、バージョン／アンカーの不一致による `LAN_SETTINGS_VERSION` 失敗を防止。
- **未検証 / 未受入、ローカルテスト署名プレリリース**：実際の rc.2 ランタイムアーカイブとテストフィクスチャ、バージョン間データ互換、旧版 recovery の全量検証は未完了です。APK はローカルでビルドしましたが、4 言語で rc.2 文案が不足しているため `verifyWebLanguages` はスキップし、実機受入も未完了です。本パッケージは公式リリースではなく、完全な受入も通っていません。
