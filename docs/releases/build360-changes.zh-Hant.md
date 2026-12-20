# DSHA 0.3.0-20261220.1043-dsh0.3.0-rc.4 / build360

- 內建 DSH 從 `0.3.0-rc.2` 升級到 `0.3.0-rc.4`：`tools/dsh-runtime` 全部 131 個依賴與 `package-lock.json` 同步；61 個 active 執行期補丁與專用補丁的版本鎖、`packageIntegrity` 按 rc.4 更新，重新產生 `dsh-runtime.bin`（207,711,884 B，SHA-256 `4c6f3fe4…`）。
- 版本契約同步：`Constants.DSH_VERSION`、`DshVersionPolicy`（rc.4 排第 5 級）、`RuntimeTools` 的 LAN 設定契約、`lan-settings-upstream-contract.json`、`runtime-descriptor.json`（dataRead 增加 rc.2，runtimeId `5c0879c4…`）與 `managed-package-proofs.json`。
- 資料相容：rc.2 與 rc.4 的儲存、會話與設定核心讀取模組按程式碼位元組比對一致，僅宣告 `dsh-0.3.0-rc.2` 的前向讀取；未宣告更早版本或回滾邊。
- 版本與文件：`versionCode 360` / `0.3.0-20261220.1043-dsh0.3.0-rc.4`，README、BUILD、AGENTS、CHANGELOG 與十語種說明同步。
- **未驗證 / 未驗收**：本機已完成 Linux arm64 執行期封存、受管證明與描述符校驗；Gradle/JUnit、完整 host 測試、真機覆蓋升級與舊版恢復未執行。既有 `fixed-inputs-20261105e` 大包仍是舊執行期，CI 發佈前需按新 `dsh-runtime.bin` 重建並上傳固定輸入包。
- **本機建置**：已在本機完成 Gradle `assembleStandardRelease` 未簽名建置，並以本地測試憑證完成 v1/v2/v3 簽名、16KB zipalign 與 APK 資產校驗（套件名 `dsh.android.client` / versionCode 360）；真機覆蓋升級與完整單測仍未執行。
