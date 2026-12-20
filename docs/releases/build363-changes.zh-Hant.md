# DSHX 0.3.3-20261220.1409-dsh0.3.0-rc.4 / build363

- 登入修復加強：原生 OAuth 補丁的延遲彈窗現在優先呼叫 `window.DshxNativeBridge.openExternal(url)`，直接經 WebView 原生訊息橋開啟系統瀏覽器，不再依賴 `window.location.assign` 是否被攔截；WebView 也把任何非本地主框架 http/https 導航直接交給系統瀏覽器。
- 啟動動畫與速度：啟動頁改為 DSHX 專屬 MD3 Expressive 開場（新圖示彈性放大、粗體 DSHX 字標與標語、光暈漸顯），移除舊 HARNESS 描線動畫；最短展示由 1200ms 降為 800ms，退場由 600ms 縮短為 450ms。
- 關於頁清理：徹底移除 QQ 群常數、開啟方法和 `about_qq` 佈局/綁定，只保留 GitHub 倉庫與問題回饋。
- 執行效率：冷安裝/維護期間繼續跳過啟動更新檢查；沿用相同套件名 `com.dshx.android` 與測試憑證，可直接覆蓋 build362 並保留資料。
- 版本：versionCode 363 / `0.3.3-20261220.1409-dsh0.3.0-rc.4`。**未驗證 / 未驗收**：真機登入回跳與完整單測未執行；本地測試憑證簽名非官方發佈。
