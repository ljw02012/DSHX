# DSHA 0.3.0-20261215.1900-dsh0.3.0-rc.2 / build358

- 升級內建 DSH：從 0.2.2-rc.1 升級到 0.3.0-rc.2；61 個 active 執行期補丁與 specialized 補丁按 rc.2 重新錨定，host manifest 255 項。
- 固定 Node 執行環境：鎖定 Node 24.22.3，補齊 Node 執行期門禁、安裝配置、準備戳與 APK 來源位元組摘要門禁。
- rc.2 適配：橋接驗證、WebServer 准入、任務通知、status-overlay、launch-target、fs-search-scope、conversation-stop、profile-settings、RuntimeTrial 等；內建外掛與 mcp-version-negotiation 適配；新增 user-only skill approval 補丁。
- **未驗證 / 未驗收**：尚未完成真實 rc.2 執行期封存與測試夾具全量驗證，未執行 Android / 真機 / APK 建置，Schedule / SQLite 跨版本資料相容與舊版 recovery 未驗證；本版本尚未發布，也未通過完整驗收。
