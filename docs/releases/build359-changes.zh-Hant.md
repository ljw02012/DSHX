# DSHA 0.3.0-20261216.0755-dsh0.3.0-rc.2 / build359

- 升級內建 DSH：從 0.2.2-rc.1 升級到 0.3.0-rc.2；61 個 active 執行期補丁與 specialized 補丁按 rc.2 重新錨定，host manifest 255 項。
- 固定 Node 執行環境：鎖定 Node 24.22.3，補齊 Node 執行期門禁、安裝配置、準備戳與 APK 來源位元組摘要門禁。
- rc.2 適配：橋接驗證、WebServer 准入、任務通知、status-overlay、launch-target、fs-search-scope、conversation-stop、profile-settings、RuntimeTrial 等；內建外掛與 mcp-version-negotiation 適配；新增 user-only skill approval 補丁。
- 修復首次準備環境的 LAN 設定寫回契約：`RuntimeTools` 只識別目前內建 `0.3.0-rc.2`，要求契約中的 5 個錨點；`DshVersionPolicy` 補上 rc.2，避免首次安裝準備階段因版本／錨點不匹配報 `LAN_SETTINGS_VERSION`。
- **未驗證 / 未驗收，本地測試簽名預發佈**：真實 rc.2 執行期封存與測試夾具、跨版本資料相容和舊版 recovery 仍未全部驗證；已在本機完成 APK 建置（`verifyWebLanguages` 因 4 種語言缺 rc.2 文案跳過），真機驗收仍待完成。本包不是官方發佈，也未通過完整驗收。
