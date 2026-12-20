# DSHA 0.3.0-20261220.1043-dsh0.3.0-rc.4 / build360

- 同梱 DSH を `0.3.0-rc.2` から `0.3.0-rc.4` に更新：`tools/dsh-runtime` の全 131 依存と `package-lock.json` を同期し、61 件の active ランタイムパッチと specialized パッチの版固定・`packageIntegrity` を rc.4 に更新、`dsh-runtime.bin` を再構築しました（207,711,884 B、SHA-256 `4c6f3fe4…`）。
- 版契約の同期：`Constants.DSH_VERSION`、`DshVersionPolicy`（rc.4 は第 5 段階）、`RuntimeTools` の LAN 設定契約、`lan-settings-upstream-contract.json`、`runtime-descriptor.json`（dataRead に rc.2 を追加、runtimeId `5c0879c4…`）、`managed-package-proofs.json`。
- データ互換：rc.2 と rc.4 のストレージ・セッション・設定の主要リーダーはコードバイトが一致。`dsh-0.3.0-rc.2` の前方読み取りのみ宣言し、それ以前の版やロールバック辺は宣言しません。
- 版と文書：`versionCode 360` / `0.3.0-20261220.1043-dsh0.3.0-rc.4`。README、BUILD、AGENTS、CHANGELOG と十言語の説明を同期。
- **未検証 / 未受入**：Linux arm64 のランタイムアーカイブ、管理証明、記述子はローカルで検証済み。Gradle/JUnit、全 host テスト、実機上書き更新、旧版 recovery は未実行です。既存の `fixed-inputs-20261105e` は旧ランタイムのままで、CI リリース前に新しい `dsh-runtime.bin` を含めて再構築・アップロードが必要です。
- **ローカルビルド**：Gradle `assembleStandardRelease` の未署名ビルドをローカルで完了し、ローカルテスト証明書で v1/v2/v3 署名、16KB zipalign、APK 資産検証を実施しました（パッケージ `dsh.android.client`、versionCode 360）。実機上書き更新と全単体テストは未実行です。
